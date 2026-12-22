using System;
using System.Runtime.InteropServices;
public static class OllamaMeter {
    [DllImport("kernel32.dll", EntryPoint="CreateJobObjectW", CharSet=CharSet.Unicode)]
    public static extern IntPtr Create(IntPtr attributes, string name);
    [DllImport("kernel32.dll")]
    public static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll")]
    static extern bool QueryInformationJobObject(IntPtr job, int info, IntPtr data, uint size, IntPtr returned);
    [DllImport("kernel32.dll")]
    public static extern bool CloseHandle(IntPtr job);

    public static int[] Members(IntPtr job) {
        const int size = 8 + 64 * 8;
        var data = Marshal.AllocHGlobal(size);
        try {
            // JobObjectBasicProcessIdList consists of two DWORD counts and ULONG_PTR IDs.
            if (!QueryInformationJobObject(job,3,data,size,IntPtr.Zero)) throw new InvalidOperationException();
            int n = Marshal.ReadInt32(data,4);
            if(n < 0 || n > 64) throw new InvalidOperationException();
            int[] ids = new int[n];
            for (int i=0; i<n; i++) ids[i]=Marshal.ReadIntPtr(data,8+i*IntPtr.Size).ToInt32();
            return ids;
        } finally { Marshal.FreeHGlobal(data); }
    }

    // A private job meters only this newly launched server and subsequent runners.
    // No limits or termination policy are applied to the job.
    public static void Sample(int serverId) {
        using(var server=System.Diagnostics.Process.GetProcessById(serverId)){
            if(server.ProcessName!="ollama") throw new InvalidOperationException();
            var job=Create(IntPtr.Zero,null);
            if(job==IntPtr.Zero)throw new InvalidOperationException();
            try{
                if(!AssignProcessToJobObject(job,server.Handle))throw new InvalidOperationException();
                while(!server.HasExited) {
                    long bytes=0;
                    foreach(int id in Members(job)) {
                        try {
                            using(var proc=System.Diagnostics.Process.GetProcessById(id))bytes+=proc.WorkingSet64;
                        } catch(ArgumentException) { /* A runner has just exited. */ }
                    }
                    Console.WriteLine(bytes);
                    System.Threading.Thread.Sleep(300);
                }
            } finally { CloseHandle(job); }
        }
    }
}